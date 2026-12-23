"""Require complete restored NuGet scope and reject findings without publishing anything."""
import argparse
import json
import os
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]


def reject_errors(value):
    """Reject service errors and direct/transitive vulnerability entries at any report level."""
    if isinstance(value, dict):
        for name, item in value.items():
            if name in ('errors', 'serviceErrors', 'vulnerabilities') and not isinstance(item, list):
                raise ValueError('Malformed NuGet error or vulnerability evidence.')
            if name in ('error', 'errors', 'serviceErrors', 'vulnerabilities') and item:
                raise ValueError('NuGet service errors or vulnerabilities block qualification.')
            reject_errors(item)
    elif isinstance(value, list):
        for item in value:
            reject_errors(item)


def qualify_npm_report(report):
    """Reject missing, malformed, service-error or vulnerable all-dependency npm evidence."""
    if not isinstance(report, dict) or report.get('auditReportVersion') != 2 or report.get('error'):
        raise ValueError('Complete npm audit version2 evidence without service errors is required.')
    entries = report.get('vulnerabilities')
    counts = report.get('metadata', {}).get('vulnerabilities')
    if not isinstance(entries, dict) or not isinstance(counts, dict):
        raise ValueError('Complete npm vulnerability entries and severity totals are required.')
    severities = ('info', 'low', 'moderate', 'high', 'critical')
    values = [counts.get(name) for name in (*severities, 'total')]
    if any(type(value) is not int or value < 0 for value in values) or sum(values[:-1]) != values[-1]:
        raise ValueError('npm severity counts are missing or inconsistent.')
    if entries or counts['total']:
        raise ValueError('npm direct or transitive vulnerabilities block complete qualification; remediate separately, never suppress.')
    return {'auditReportVersion': 2, 'vulnerabilities': 0, 'allDependencySeverities': True}


def report_projects(report):
    """Reject empty, duplicated or malformed project scope."""
    reject_errors(report)
    if type(report.get('version')) is not int or report['version'] != 1 or not isinstance(report.get('projects'), list) or not report['projects']:
        raise ValueError('A complete version1 NuGet JSON project report is required.')
    projects = {}
    for project in report['projects']:
        if not isinstance(project, dict) or not isinstance(project.get('path'), str):
            raise ValueError('Every audited project requires a path.')
        path = str(Path(project['path']).resolve())
        if path in projects:
            raise ValueError('Duplicate audited project.')
        projects[path] = project
    return projects


def frameworks(project, required):
    """Only complete inventory can establish a clean filtered report's omitted frameworks."""
    rows = project.get('frameworks')
    if rows is None and not required:
        return set()
    if not isinstance(rows, list) or not rows:
        raise ValueError('Complete nonempty framework inventory is required.')
    names = [row.get('framework') if isinstance(row, dict) else None for row in rows]
    if any(not isinstance(name, str) or not name for name in names) or len(set(names)) != len(names):
        raise ValueError('Invalid or duplicate audited frameworks.')
    return set(names)


def qualify_reports(filtered, inventory, restored_scope):
    """Bind filtered and complete reports to every actual restored project/framework."""
    filtered_projects = report_projects(filtered)
    inventory_projects = report_projects(inventory)
    if set(filtered_projects) != set(restored_scope) or set(inventory_projects) != set(restored_scope):
        raise ValueError('Audited project scope differs from restored source scope.')
    for path, expected in restored_scope.items():
        if not expected or frameworks(inventory_projects[path], True) != set(expected):
            raise ValueError('Inventory framework scope differs from restored source scope.')
        present = frameworks(filtered_projects[path], False)
        if present and present != set(expected):
            raise ValueError('Filtered framework scope differs from restored source scope.')
    return {'projects': len(restored_scope), 'frameworks': sum(len(value) for value in restored_scope.values()), 'vulnerabilities': 0}


def restored_projects():
    """Match the evaluated inventory to actual project.assets.json identities."""
    inventory = json.loads((ROOT / 'eng/package-inventory.json').read_text())
    paths = [package['project'] for package in inventory['packages']] + inventory['excludedProjects']
    result = {}
    for relative in paths:
        path = (ROOT / relative).resolve()
        if not path.is_relative_to(ROOT) or not path.is_file():
            raise ValueError('Project must be an explicit source file.')
        assets = json.loads((path.parent / 'obj/project.assets.json').read_text())
        restore = assets['project']['restore']
        if Path(restore['projectPath']).resolve() != path:
            raise ValueError('Restored project identity differs from source.')
        targets = restore['originalTargetFrameworks']
        if not isinstance(targets, list) or not targets:
            raise ValueError('Restored frameworks are required.')
        result[str(path)] = set(targets)
    if len(result) != len(paths):
        raise ValueError('Duplicate source projects.')
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--npm-only', action='store_true', help='Enforce Node security inside the shared controller analyzer stage.')
    args = parser.parse_args()
    output = ROOT / 'artifacts/security'
    output.mkdir(parents=True, exist_ok=True)
    environment = dict(os.environ)
    for name in list(environment):
        if name in ('GH_TOKEN', 'GITHUB_TOKEN', 'NUGET_API_KEY', 'NPM_TOKEN', 'NODE_AUTH_TOKEN') or name.endswith('_A2A_TOKEN'):
            environment.pop(name)
    if args.npm_only:
        npm = subprocess.run(['npm', 'audit', '--json'], cwd=ROOT, env=environment, capture_output=True, text=True)
        (output / 'npm-audit.json').write_text(npm.stdout)
        (output / 'npm-audit.log').write_text(npm.stderr)
        result = qualify_npm_report(json.loads(npm.stdout))
        npm.check_returncode()
        (output / 'npm-summary.json').write_text(json.dumps(result, indent=2) + '\n')
        print(json.dumps(result))
        return
    reports = []
    for name, extra in [('security', ['--vulnerable']), ('security-inventory', [])]:
        command = ['dotnet', 'list', 'Zoorce.slnx', 'package', '--include-transitive', '--format', 'json', '--no-restore', *extra]
        process = subprocess.run(command, cwd=ROOT, env=environment, capture_output=True, text=True)
        (output / (name + '.json')).write_text(process.stdout)
        (output / (name + '.log')).write_text(process.stderr)
        process.check_returncode()
        reports.append(json.loads(process.stdout))
    result = qualify_reports(*reports, restored_projects())
    (output / 'nuget-summary.json').write_text(json.dumps(result, indent=2) + '\n')
    npm = subprocess.run(['npm', 'audit', '--json'], cwd=ROOT, env=environment, capture_output=True, text=True)
    (output / 'npm-audit.json').write_text(npm.stdout)
    (output / 'npm-audit.log').write_text(npm.stderr)
    try:
        npm_result = qualify_npm_report(json.loads(npm.stdout))
        npm.check_returncode()
    except (ValueError, subprocess.CalledProcessError) as error:
        (output / 'summary.json').write_text(json.dumps({'status': 'blocked', 'nuget': result,
            'npm': {'exitCode': npm.returncode, 'qualified': False}, 'error': str(error)}, indent=2) + '\n')
        raise
    summary = {'status': 'passed', 'nuget': result, 'npm': npm_result}
    (output / 'summary.json').write_text(json.dumps(summary, indent=2) + '\n')
    print(json.dumps(summary))


if __name__ == '__main__':
    main()
