"""Prova installazione e aggiornamento contro una repo git locale. Uso: uv run python -m unittest discover tests"""
import importlib
import os
import pathlib
import sys
import tempfile
import tomllib
import unittest

from dulwich import porcelain

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "launcher"))
AUTHOR = b"Test <test@example.invalid>"


class UpdateTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(folder.cleanup)
        self.source = pathlib.Path(folder.name, "origine")
        self.home = pathlib.Path(folder.name, "con spazi", "EVE-Explorer")
        porcelain.init(str(self.source)).close()
        with porcelain.open_repo_closing(str(self.source)) as repo:
            repo.refs.set_symbolic_ref(b"HEAD", b"refs/heads/stable")
        os.environ["EVE_SOURCE"] = str(self.source)
        self.update = importlib.reload(importlib.import_module("update"))
        self.publish({"app/index.html": "uno", "app/vecchio.js": "x"})

    def publish(self, files, removed=()):
        for name, text in files.items():
            target = self.source / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(text)
        for name in removed:
            (self.source / name).unlink()
        with porcelain.open_repo_closing(str(self.source)) as repo:
            porcelain.add(repo, [str(self.source / n) for n in (*files, *removed)])
            porcelain.commit(repo, message=b"versione", author=AUTHOR, committer=AUTHOR)

    def read(self, name):
        return (self.home / name).read_text()

    def test_install_then_update(self):
        (self.home / ".uv").mkdir(parents=True)  # uv può essere già nella cartella
        self.assertTrue(self.update.update(self.home))
        self.assertEqual(self.read("app/index.html"), "uno")
        self.assertFalse(self.update.update(self.home))
        self.publish({"app/index.html": "due", "app/nuovo.js": "y"}, removed=["app/vecchio.js"])
        self.assertTrue(self.update.update(self.home))
        self.assertEqual(self.read("app/index.html"), "due")
        self.assertEqual(self.read("app/nuovo.js"), "y")
        self.assertFalse((self.home / "app/vecchio.js").exists())
        self.assertTrue((self.home / ".uv").exists())

    def test_interrupted_update_is_repeated(self):
        self.update.update(self.home)
        (self.home / ".git" / self.update.MARKER).unlink()
        (self.home / "app/index.html").unlink()
        self.assertTrue(self.update.update(self.home))
        self.assertEqual(self.read("app/index.html"), "uno")

    def test_leaves_other_projects_alone(self):
        self.home.mkdir(parents=True)
        porcelain.init(str(self.home)).close()
        (self.home / "mio.txt").write_text("importante")
        with self.assertRaises(RuntimeError):
            self.update.update(self.home)
        self.assertEqual(self.read("mio.txt"), "importante")

    def test_same_dependencies_in_script_and_project(self):
        script = (ROOT / "launcher/update.py").read_text().split("# ///")[1]
        inline = tomllib.loads("\n".join(line.removeprefix("# ") for line in script.splitlines()[1:]))
        project = tomllib.loads((ROOT / "pyproject.toml").read_text())["project"]
        self.assertEqual(inline["dependencies"], project["dependencies"])
        self.assertEqual(inline["requires-python"], project["requires-python"])


if __name__ == "__main__":
    unittest.main()
