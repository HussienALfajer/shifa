// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'ready_group.dart';
import 'service_dental.dart';

part 'ready_treatment.g.dart';

@JsonSerializable()
class ReadyTreatment {
  const ReadyTreatment({
    required this.dental,
    required this.group,
    required this.key,
    required this.name,
    required this.taken,
  });

  factory ReadyTreatment.fromJson(Map<String, Object?> json) =>
      _$ReadyTreatmentFromJson(json);

  final ServiceDental dental;
  final ReadyGroup group;
  final String key;
  final String name;
  final bool taken;

  Map<String, Object?> toJson() => _$ReadyTreatmentToJson(this);
}
