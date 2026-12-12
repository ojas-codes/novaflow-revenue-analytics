"""
NovaFlow Revenue & Retention Intelligence
One-command reproducible pipeline runner.

Usage:
    python run_all.py
"""

import subprocess
import sys
import os

ROOT = os.path.dirname(os.path.abspath(__file__))
SCRIPTS = [
    os.path.join(ROOT, "src", "01_generate_raw_data.py"),
    os.path.join(ROOT, "src", "02_data_cleaning_and_etl.py"),
    os.path.join(ROOT, "src", "03_run_analytics_and_stats.py"),
]


def main():
    for script in SCRIPTS:
        print(f"\n>>> Running {os.path.relpath(script, ROOT)} ...")
        res = subprocess.run([sys.executable, script], check=False)
        if res.returncode != 0:
            sys.exit(res.returncode)
    print("\nAll pipeline stages completed successfully.")
    print(f"Open dashboard: {os.path.join(ROOT, 'dashboard', 'index.html')}")


if __name__ == "__main__":
    main()
