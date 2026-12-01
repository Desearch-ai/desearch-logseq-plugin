"""Validate retained transport, candidate, and corresponding source; never rebuild."""
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys
import tarfile
import zipfile


def sha(data):
    return hashlib.sha256(data).hexdigest()


def ingest(outer_path, metadata_path, product_path):
    pins = json.loads(Path(__file__).with_name("candidate.json").read_text())
    product = Path(product_path).resolve()
    metadata = json.loads(Path(metadata_path).read_text())
    assert metadata["id"] == pins["artifactId"]
    assert metadata["name"] == "logseq-native-macos-verification"
    assert metadata["expired"] is False
    assert metadata["digest"] == "sha256:" + pins["outerSha256"]
    run = metadata["workflow_run"]
    assert run["id"] == pins["runId"]
    assert run["head_sha"] == pins["sourceCommit"]
    assert run["repository_id"] == pins["repositoryId"]
    assert run["head_repository_id"] == pins["repositoryId"]

    def git(*args):
        return subprocess.check_output(["git", "-C", str(product), *args])

    assert git("rev-parse", "HEAD").decode().strip() == pins["sourceCommit"]
    subprocess.run(["git", "-C", str(product), "diff", "--quiet"], check=True)
    subprocess.run(["git", "-C", str(product), "diff", "--cached", "--quiet"], check=True)
    outer_bytes = Path(outer_path).read_bytes()
    assert sha(outer_bytes) == pins["outerSha256"]
    with zipfile.ZipFile(io.BytesIO(outer_bytes)) as outer:
        assert len(outer.namelist()) == len(set(outer.namelist())) == 5
        candidate = outer.read("artifacts/desearch-logseq-plugin-0.1.0.zip")
        original_manifest = json.loads(outer.read("verification/tested-artifact.json"))
    assert original_manifest["sourceCommit"] == pins["sourceCommit"]
    assert original_manifest["zipSha256"] == pins["zipSha256"]
    assert original_manifest["members"] == pins["members"]
    assert sha(candidate) == pins["zipSha256"]
    with zipfile.ZipFile(io.BytesIO(candidate)) as package:
        names = package.namelist()
        assert len(names) == len(set(names)) == 31
        assert set(names) == set(pins["members"])
        for name, expected in pins["members"].items():
            assert sha(package.read(name)) == expected
        build = json.loads(package.read("BUILD-INFO.json"))
        assert build["sourceCommit"] == pins["sourceCommit"]
        assert build["dirty"] is False
        assert build["node"] == "24.16.0" and build["npm"] == "11.13.0"
        with tarfile.open(fileobj=io.BytesIO(package.read("corresponding-source.tar.gz"))) as tar:
            files = [entry for entry in tar.getmembers() if entry.isfile()]
            tracked = git("ls-tree", "-r", "--name-only", "HEAD").decode().splitlines()
            assert len(files) == 67
            assert len({entry.name for entry in files}) == len(files)
            # The pinned package builder excludes GitHub CI from corresponding
            # source. Validate the exact omission, not an open-ended subset.
            assert len(tracked) == 68
            assert {entry.name for entry in files} == set(tracked) - {
                ".github/workflows/native-macos.yml"
            }
            for entry in files:
                data = tar.extractfile(entry).read()
                assert data == git("show", "HEAD:" + entry.name)
                assert data == (product / entry.name).read_bytes()
    assert sha((product / "scripts/native-macos-smoke.js").read_bytes()) == pins["nativeCallerSha256"]
    assert sha((product / "scripts/native-host.js").read_bytes()) == pins["nativeHostSha256"]
    destination = product / "artifacts/desearch-logseq-plugin-0.1.0.zip"
    destination.parent.mkdir(exist_ok=True)
    assert not destination.exists(), "Refuse to replace a candidate or rebuild"
    destination.write_bytes(candidate)
    result = {
        "artifactId": pins["artifactId"], "originalRunId": pins["runId"],
        "sourceCommit": pins["sourceCommit"], "outerSha256": sha(outer_bytes),
        "zipSha256": sha(candidate), "verifiedMembers": 31,
        "verifiedCorrespondingSourceFiles": 67, "rebuilt": False,
    }
    output = product / "verification"
    output.mkdir(exist_ok=True)
    (output / "retained-ingestion.json").write_text(json.dumps(result, indent=2) + "\n")
    print("Retained artifact verified: 31 members, 67 corresponding-source files; no rebuild.")
    return result


if __name__ == "__main__":
    ingest(*sys.argv[1:])
