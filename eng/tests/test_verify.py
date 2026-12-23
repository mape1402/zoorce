"""Non-publishing negative cases for version consistency and the original90percent scoped line gate and complete evidence."""
import importlib.util
from pathlib import Path
from unittest.mock import patch
from decimal import Decimal
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('verify', Path(__file__).parents[1] / 'verify.py')
verify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verify)


class VerificationTests(unittest.TestCase):
    def test_shared_controller_analyzer_stage_also_enforces_node_security(self):
        calls = []
        with patch.object(verify.sys, 'argv', ['verify.py', 'analyzers']), patch.object(verify, 'run', side_effect=calls.append):
            verify.main()
        self.assertTrue(any('eng/audit.py' in command and '--npm-only' in command for command in calls))

    def test_same_internal_version_is_applied_to_every_version_provider(self):
        args = verify.version_arguments(environment={'INTERNAL_VERSION': '0.0.0-build.123.1'})
        for name in ('Version', 'PackageVersion', 'MinVerVersion', 'MinVerVersionOverride'):
            self.assertIn(f'-p:{name}=0.0.0-build.123.1', args)
        self.assertIn('-p:MinVerSkip=true', args)

    def test_unselected_version_keeps_the_source_version_provider(self):
        self.assertEqual([], verify.version_arguments(environment={}))

    def test_conflicting_versions_fail_instead_of_selecting_a_cohort(self):
        with self.assertRaises(ValueError):
            verify.version_arguments(environment={'INTERNAL_VERSION': '0.0.0-build.123.1', 'PUBLIC_VERSION': '1.2.3'})

    def test_invalid_versions_are_not_passed_to_msbuild(self):
        for value in ('1.2.3 -p:Other=true', '01.2.3', 'unversioned', '1.2'):
            with self.subTest(value=value), self.assertRaises(ValueError):
                verify.version_arguments(value, {})

    def report(self, attributes):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        path = Path(directory.name) / 'coverage.xml'
        path.write_text('<coverage ' + ' '.join(f'{key}="{value}"' for key, value in attributes.items()) + '/>')
        return path

    def counts(self, line=90, branch=0):
        return {'lines-covered': line, 'lines-valid': 100, 'branches-covered': branch, 'branches-valid': 100}

    def test_both_exact_floors_are_accepted(self):
        with patch.dict(verify.MINIMUMS, {'lines': Decimal('90'), 'branches': Decimal('0')}):
            self.assertEqual('0', verify.coverage_counts(self.report(self.counts()))['branches']['percent'])

    def test_line_or_branch_below_the_floor_is_rejected(self):
        for line, branch in [(89, 100), (100, -1)]:
            with patch.dict(verify.MINIMUMS, {'lines': Decimal('90'), 'branches': Decimal('0')}), self.subTest(line=line, branch=branch), self.assertRaises(ValueError):
                verify.coverage_counts(self.report(self.counts(line, branch)))

    def test_empty_missing_or_impossible_counts_fail_closed(self):
        for values in [{}, self.counts(101), {**self.counts(), 'branches-valid': 0}, {**self.counts(), 'lines-covered': -1}]:
            with self.subTest(values=values), self.assertRaises((ValueError, KeyError)):
                verify.coverage_counts(self.report(values))

    def test_identical_attachment_copies_do_not_duplicate_coverage(self):
        first = self.report(self.counts())
        second = first.with_name('attachment.xml')
        second.write_bytes(first.read_bytes())
        self.assertEqual(first, verify.select_coverage_report([first, second]))

    def test_different_coverage_datasets_are_not_silently_selected(self):
        with self.assertRaises(ValueError):
            verify.select_coverage_report([self.report(self.counts()), self.report(self.counts(83))])

    def test_missing_substituted_or_duplicate_coverage_assemblies_are_rejected(self):
        for names in [[], ['Zoorce'], ['Zoorce', 'Zoorce.Playground'], ['Zoorce', 'Zoorce']]:
            path = self.report(self.counts())
            path.write_text('<coverage><packages>' + ''.join('<package name="' + name + '"/>' for name in names) + '</packages></coverage>')
            with self.subTest(names=names), self.assertRaises(ValueError):
                verify.validate_coverage_scope(path)

    def test_all_thirteen_reviewed_coverage_assemblies_are_required(self):
        path = self.report(self.counts())
        path.write_text('<coverage><packages><package name="Zoorce.Web.UI"/><package name="Zoorce.Web.UI.Abstractions"/><package name="Zoorce.Web.UI.Charts"/><package name="Zoorce.Web.UI.Data"/><package name="Zoorce.Web.UI.DataGrid"/><package name="Zoorce.Web.UI.Diagrams"/><package name="Zoorce.Web.UI.Forms"/><package name="Zoorce.Web.UI.Foundation"/><package name="Zoorce.Web.UI.Layout"/><package name="Zoorce.Web.UI.Navigation"/><package name="Zoorce.Web.UI.Realtime.SignalR"/><package name="Zoorce.Web.UI.Theming"/><package name="Zoorce.Web.UI.Timelines"/></packages></coverage>')
        verify.validate_coverage_scope(path)

    def test_missing_coverage_dataset_is_rejected(self):
        with self.assertRaises(ValueError):
            verify.select_coverage_report([])


if __name__ == '__main__':
    unittest.main()
