# Backlog: later phases (dental, orthopedics, imaging)

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **high** · Imaging gateway rules for Phase D (ADR-0035): audit STOW attempts, every study and QIDO results; one network per tenant; asymmetric tokens; per-IP limits; Orthanc's index holds patient tags in clear. · When the Phase D imaging gateway is specified · 0.3-S4a
- **low** · The S4 PHI check of DICOM files should also flag non-empty private tags and the PS3.15 Annex E Basic Profile tags (PatientAge, StudyTime, StationName, BurnedInAnnotation). · Before Phase D reuses the check or a new DICOM file is committed · 0.3-S4a
