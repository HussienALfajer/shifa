// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinic_export_action.dart';
import 'clinic_export_part.dart';
import 'clinic_export_person.dart';
import 'clinic_export_state_name.dart';
import 'clinic_export_step_name.dart';

part 'export_job.g.dart';

@JsonSerializable()
class ExportJob {
  const ExportJob({
    required this.allowed,
    required this.clinical,
    required this.done,
    required this.endedAt,
    required this.endedBy,
    required this.expiresAt,
    required this.id,
    required this.mine,
    required this.parts,
    required this.place,
    required this.progressPct,
    required this.readyAt,
    required this.startedAt,
    required this.startedBy,
    required this.state,
    required this.step,
    required this.total,
    required this.withFiles,
  });

  factory ExportJob.fromJson(Map<String, Object?> json) =>
      _$ExportJobFromJson(json);

  final List<ClinicExportAction> allowed;
  final bool clinical;
  final int done;
  @JsonKey(includeIfNull: true)
  final DateTime? endedAt;
  @JsonKey(includeIfNull: true)
  final ClinicExportPerson? endedBy;
  @JsonKey(includeIfNull: true)
  final DateTime? expiresAt;
  final String id;
  final bool mine;
  final List<ClinicExportPart> parts;
  @JsonKey(includeIfNull: true)
  final int? place;
  final int progressPct;
  @JsonKey(includeIfNull: true)
  final DateTime? readyAt;
  final DateTime startedAt;
  final ClinicExportPerson startedBy;
  final ClinicExportStateName state;
  @JsonKey(includeIfNull: true)
  final ClinicExportStepName? step;
  final int total;
  final bool withFiles;

  Map<String, Object?> toJson() => _$ExportJobToJson(this);
}
