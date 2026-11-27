# Calculation rules

The public Lo Shu tool counts raw birth-date digits. It shows zero separately and orders cells as 4/9/2, 3/5/7, 8/1/6. The Chaldean tool uses traditional Latin letter values 1–8 and shows totals plus single-digit reductions. Neither public tool uses the private rule version registry.

The rule editor accepts JSON for four owner-supplied calculation types. The interpreter supports inputs `day`, `month`, `year`, `asOfMonth` and `asOfYear`, bounded nonnegative integer constants, addition and single-digit reduction. Reduction preserves zero. Depth, node count and branching are bounded.

Synthetic example for testing the interpreter only:

```json
{"op":"reduce","value":{"op":"add","terms":[{"op":"input","key":"day"},{"op":"number","value":10}]}}
```

```json
[{"dateOfBirth":"2001-01-05","asOf":"2026-11-27","expected":6}]
```

Enter a draft under its rule key, test against owner-reviewed sample inputs, then save. The owner may activate a passing version. Activating an earlier passing version rolls back the active pointer. Version content stays immutable and activations are audited. Production analysis still needs approved rule semantics and an execution path that resolves approved versions. Additional rules for compatibility, interpretations, recommendations and spelling suggestions remain to be implemented.
