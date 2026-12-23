"""Exercise incomplete, unavailable and vulnerable audit evidence without a registry write."""
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('audit', Path(__file__).parents[1] / 'audit.py')
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


class NpmAuditTests(unittest.TestCase):
    def clean(self):
        return {'auditReportVersion': 2, 'vulnerabilities': {}, 'metadata': {'vulnerabilities':
                {name: 0 for name in ('info', 'low', 'moderate', 'high', 'critical', 'total')}}}

    def test_complete_zero_finding_report_passes(self):
        self.assertEqual(0, audit.qualify_npm_report(self.clean())['vulnerabilities'])

    def test_each_direct_or_transitive_severity_blocks(self):
        for severity in ('info', 'low', 'moderate', 'high', 'critical'):
            report = self.clean()
            report['metadata']['vulnerabilities'].update({severity: 1, 'total': 1})
            report['vulnerabilities']['Fixture'] = {'severity': severity, 'isDirect': False}
            with self.subTest(severity=severity), self.assertRaises(ValueError):
                audit.qualify_npm_report(report)

    def test_service_error_and_incomplete_evidence_fail_closed(self):
        for report in ({}, None, {**self.clean(), 'error': {'code': 'UNAVAILABLE'}},
                       {**self.clean(), 'auditReportVersion': 1}, {**self.clean(), 'vulnerabilities': []},
                       {**self.clean(), 'metadata': {}}):
            with self.subTest(report=report), self.assertRaises(ValueError):
                audit.qualify_npm_report(report)

    def test_inconsistent_negative_boolean_or_missing_counts_fail_closed(self):
        for changes in ({'high': 1}, {'total': 1}, {'low': -1}, {'high': True}, {'total': None}):
            report = self.clean()
            report['metadata']['vulnerabilities'].update(changes)
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                audit.qualify_npm_report(report)


class AuditTests(unittest.TestCase):
    def setUp(self):
        self.path = str(Path('/source/Core/Core.csproj').resolve())
        self.scope = {self.path: {'net8.0', 'net9.0'}}
        self.filtered = {'version': 1, 'projects': [{'path': self.path}]}
        self.inventory = {'version': 1, 'projects': [{'path': self.path, 'frameworks': [{'framework': 'net8.0'}, {'framework': 'net9.0'}]}]}

    def test_clean_filtered_omissions_require_the_complete_restored_inventory(self):
        self.assertEqual(2, audit.qualify_reports(self.filtered, self.inventory, self.scope)['frameworks'])

    def test_missing_project_cannot_look_clean(self):
        with self.assertRaises(ValueError):
            audit.qualify_reports({'version': 1, 'projects': []}, self.inventory, self.scope)

    def test_incomplete_inventory_frameworks_fail_closed(self):
        self.inventory['projects'][0]['frameworks'].pop()
        with self.assertRaises(ValueError):
            audit.qualify_reports(self.filtered, self.inventory, self.scope)

    def test_framework_restricted_filtered_report_is_rejected(self):
        self.filtered['projects'][0]['frameworks'] = [{'framework': 'net8.0'}]
        with self.assertRaises(ValueError):
            audit.qualify_reports(self.filtered, self.inventory, self.scope)

    def test_direct_and_transitive_vulnerabilities_are_rejected(self):
        for key in ('topLevelPackages', 'transitivePackages'):
            with self.subTest(package_set=key), self.assertRaises(ValueError):
                report = {'version': 1, 'projects': [{'path': self.path, 'frameworks': [{'framework': 'net8.0', key: [{'id': 'Fixture', 'vulnerabilities': [{'severity': 'High'}]}]}]}]}
                audit.qualify_reports(report, self.inventory, self.scope)

    def test_service_errors_are_not_absence_of_vulnerabilities(self):
        self.filtered['errors'] = ['Service unavailable']
        with self.assertRaises(ValueError):
            audit.qualify_reports(self.filtered, self.inventory, self.scope)

    def test_duplicate_and_substituted_projects_are_rejected(self):
        for path in (self.path, str(Path('/source/Other.csproj').resolve())):
            with self.subTest(path=path), self.assertRaises(ValueError):
                report = {'version': 1, 'projects': [{'path': self.path}, {'path': path}]}
                audit.qualify_reports(report, self.inventory, self.scope)

    def test_malformed_vulnerability_and_error_fields_fail_closed(self):
        for name, value in [('vulnerabilities', None), ('errors', ''), ('serviceErrors', {})]:
            with self.subTest(name=name), self.assertRaises(ValueError):
                audit.qualify_reports({**self.filtered, name: value}, self.inventory, self.scope)

    def test_boolean_report_version_is_not_a_schema_version(self):
        with self.assertRaises(ValueError):
            audit.qualify_reports({**self.filtered, 'version': True}, self.inventory, self.scope)


if __name__ == '__main__':
    unittest.main()
