export default {
  "head": "5d91f2644ed82a85e64bde4f007229d30da95d07",
  "subject": "Speed up the sleigh and reward streaks. TODO fix skipped lanterns tomorrow",
  "from": "40dbf9c71e0157c90d5495cf44d5497084077854",
  "path": "route.mjs",
  "tests": [
    "route.test.mjs"
  ],
  "before": {
    "passed": 5,
    "total": 7,
    "failed": 2,
    "failures": [
      "crosses the whole porch",
      "reverse pass"
    ]
  },
  "after": {
    "passed": 7,
    "total": 7,
    "failed": 0,
    "failures": []
  },
  "attempts": [
    {
      "path": "route.mjs",
      "rev": "40dbf9c71e0157c90d5495cf44d5497084077854",
      "passed": 4
    },
    {
      "path": "route.mjs",
      "rev": "40dbf9c71e0157c90d5495cf44d5497084077854",
      "passed": 7
    }
  ],
  "patch": "diff --git a/route.mjs b/route.mjs\nindex d49fc89..59819a0 100644\n--- a/route.mjs\n+++ b/route.mjs\n@@ -1,5 +1,5 @@\n export function arrives(from, to, porch, radius) {\n-  const closest = to;\n+  const closest = Math.max(Math.min(from, to), Math.min(porch, Math.max(from, to)));\n   return Math.abs(closest - porch) <= radius;\n }\n \n"
};
