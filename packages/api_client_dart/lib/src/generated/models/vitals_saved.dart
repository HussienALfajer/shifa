// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'vitals_set.dart';

part 'vitals_saved.g.dart';

@JsonSerializable()
class VitalsSaved {
  const VitalsSaved({required this.setValue, required this.visitId});

  factory VitalsSaved.fromJson(Map<String, Object?> json) =>
      _$VitalsSavedFromJson(json);

  /// The name has been replaced because it contains a keyword. Original name: `set`.
  @JsonKey(name: 'set')
  final VitalsSet setValue;
  final String visitId;

  Map<String, Object?> toJson() => _$VitalsSavedToJson(this);
}
