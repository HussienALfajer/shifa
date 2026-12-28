// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'tooth_end_kind.dart';

part 'tooth_record_ended.g.dart';

@JsonSerializable()
class ToothRecordEnded {
  const ToothRecordEnded({
    required this.byName,
    required this.byRecordId,
    required this.how,
    required this.onValue,
    required this.reason,
  });

  factory ToothRecordEnded.fromJson(Map<String, Object?> json) =>
      _$ToothRecordEndedFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? byName;
  @JsonKey(includeIfNull: true)
  final String? byRecordId;
  final ToothEndKind how;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final String onValue;
  @JsonKey(includeIfNull: true)
  final String? reason;

  Map<String, Object?> toJson() => _$ToothRecordEndedToJson(this);
}
