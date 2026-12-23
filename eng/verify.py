"""Read-only Zoorce qualification. This script never publishes or grants release authority."""
import argparse
import hashlib
from decimal import Decimal
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
FRAMEWORKS = ('net10.0',)
COVERAGE_POLICY = json.loads((ROOT / 'eng/package-inventory.json').read_text())['coverage']
MINIMUMS = {'lines': Decimal(str(COVERAGE_POLICY['lineMinimum'])),
            'branches': Decimal(str(COVERAGE_POLICY['branchMinimum']))}


def version_arguments(explicit=None, environment=None):
    """Apply one consistent verification version without editing stable source metadata."""
    environment = os.environ if environment is None else environment
    values = {value for value in [explicit, *(environment.get(name) for name in
              ('INTERNAL_VERSION', 'PUBLIC_VERSION', 'PACKAGE_VERSION'))] if value}
    if len(values) > 1:
        raise ValueError('Conflicting verification versions.')
    if not values:
        return []
    version = values.pop()
    if not re.fullmatch(r'(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)(?:-[0-9A-Za-z]+(?:[.-][0-9A-Za-z]+)*)?', version):
        raise ValueError('Invalid verification version.')
    return [f'-p:Version={version}', f'-p:PackageVersion={version}',
            f'-p:MinVerVersion={version}', f'-p:MinVerVersionOverride={version}',
            '-p:MinVerSkip=true', '-p:ContinuousIntegrationBuild=true']


def coverage_counts(path):
    """Fail closed on missing, malformed, empty or below-floor Cobertura evidence."""
    root = ET.parse(path).getroot()
    if root.tag != 'coverage':
        raise ValueError('Cobertura coverage root is required.')
    result = {}
    for kind in ('lines', 'branches'):
        covered = int(root.attrib[kind + '-covered'])
        total = int(root.attrib[kind + '-valid'])
        if total <= 0 or covered < 0 or covered > total:
            raise ValueError('Complete nonempty coverage counts are required.')
        percent = Decimal(covered) * 100 / Decimal(total)
        result[kind] = {'covered': covered, 'total': total, 'percent': str(percent)}
        if percent < MINIMUMS[kind]:
            raise ValueError(f'{kind} coverage {percent}% is below the reviewed baseline floor {MINIMUMS[kind]}%.')
    return result


def run(command, extra_environment=None):
    """Run fixed argv without passing publishing or agent credentials to source commands."""
    environment = dict(os.environ)
    for name in list(environment):
        if name in ('GH_TOKEN', 'GITHUB_TOKEN', 'NUGET_API_KEY', 'NPM_TOKEN', 'NODE_AUTH_TOKEN') or name.endswith('_A2A_TOKEN'):
            environment.pop(name)
    environment.update(extra_environment or {})
    print('+ ' + ' '.join(command), flush=True)
    subprocess.run(command, cwd=ROOT, env=environment, check=True)


def select_coverage_report(paths):
    """Deduplicate identical collector/attachment copies; reject missing or conflicting datasets."""
    unique = {}
    for path in paths:
        unique.setdefault(hashlib.sha256(path.read_bytes()).hexdigest(), path)
    if len(unique) != 1:
        raise ValueError('Exactly one fresh unique consolidated Cobertura report is required.')
    return next(iter(unique.values()))


def validate_coverage_scope(path):
    """Require all thirteen original UI coverage assemblies; exclude samples and verifier fixtures."""
    root = ET.parse(path).getroot()
    names = [package.attrib.get('name') for package in root.findall('./packages/package')]
    expected = set(COVERAGE_POLICY['assemblies'])
    if len(names) != len(expected) or set(names) != expected:
        raise ValueError('Consolidated coverage must include exactly all evaluated library assemblies.')


def prepare_assets():
    """Use the original locked Node24 CSS pipeline, without publishing package artifacts."""
    observed = subprocess.check_output(['node', '--version'], text=True).strip()
    if not re.fullmatch(r'v24\.\d+\.\d+', observed):
        raise ValueError('The original Node24 runtime is required for UI asset qualification.')
    run(['npm', 'ci', '--no-fund', '--no-audit'])
    run(['npm', 'run', 'css:build'])


def test(version):
    """Preserve all original JS cases and the same net10 collector/settings/90percent line gate."""
    report = ROOT / 'artifacts/coverage/coverage.cobertura.xml'
    raw = ROOT / 'artifacts/coverage/raw'
    if report.exists() or (raw.exists() and any(raw.iterdir())):
        raise ValueError('Fresh coverage evidence is required; retain prior evidence outside the checkout.')
    run(['npm', 'run', 'test:js'])
    temporary_root = ROOT / 'artifacts/test-tmp'
    temporary_root.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='zoorce-vstest-', dir=temporary_root) as temporary:
        run(['dotnet', 'test', 'tests/Zoorce.Web.UI.Tests/Zoorce.Web.UI.Tests.csproj',
             '-c', 'Release', '--no-build', '--no-restore', '--framework', 'net10.0', '-m:1', '-nr:false',
             '--collect:XPlat Code Coverage', '--settings', COVERAGE_POLICY['settings'],
             '--logger', 'trx;LogFileName=Zoorce.Web.UI.Tests-net10.0.trx', '--results-directory', str(raw), *version],
            {'VSTEST_ARTIFACTS_DIRECTORY': temporary, 'TMPDIR': temporary})
    selected = select_coverage_report(sorted(raw.glob('**/coverage.cobertura.xml')))
    validate_coverage_scope(selected)
    report.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(selected, report)
    measured = coverage_counts(report)
    (report.parent / 'summary.json').write_text(json.dumps(measured, indent=2) + '\n')
    print(json.dumps({'coverage': measured, 'lineMinimum': str(MINIMUMS['lines']),
                      'branchMinimum': str(MINIMUMS['branches']), 'originalBranchGate': None}), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stage', choices=['restore', 'build', 'test', 'analyzers'])
    parser.add_argument('--version', help='Verification-only override; never a publication authorization.')
    args = parser.parse_args()
    version = version_arguments(args.version)
    if args.stage == 'restore':
        prepare_assets()
        run(['dotnet', 'restore', 'Zoorce.slnx', '-p:NuGetAudit=true', '-p:NuGetAuditMode=all',
             '-p:NuGetAuditLevel=low', '-p:TreatWarningsAsErrors=true', '-m:1', '-nr:false', *version])
    elif args.stage == 'build':
        run(['dotnet', 'build', 'Zoorce.slnx', '-c', 'Release', '--no-restore', '-m:1', '-nr:false', *version])
    elif args.stage == 'analyzers':
        run(['dotnet', 'build', 'Zoorce.slnx', '-c', 'Release', '--no-restore', '-m:1', '-nr:false',
             '--no-incremental', '-p:RunAnalyzers=true', '-p:RunAnalyzersDuringBuild=true', '-p:TreatWarningsAsErrors=true', *version])
        # The shared controller's security stage binds NuGet evidence; retain an explicit fresh Node gate here too.
        run([sys.executable, 'eng/audit.py', '--npm-only'])
    else:
        test(version)


if __name__ == '__main__':
    main()
