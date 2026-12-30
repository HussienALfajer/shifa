// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_kind.dart';
import 'consent_state.dart';
import 'document_number.dart';
import 'tooth_number.dart';

part 'tooth_consent.g.dart';

@JsonSerializable()
class ToothConsent {
  const ToothConsent({
    required this.id,
    required this.kind,
    required this.number,
    required this.onValue,
    required this.recordIds,
    required this.state,
    required this.teeth,
  });

  factory ToothConsent.fromJson(Map<String, Object?> json) =>
      _$ToothConsentFromJson(json);

  final String id;
  final ConsentKind kind;
  @JsonKey(includeIfNull: true)
  final DocumentNumber? number;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  /// The name has been replaced because it contains a keyword. Original name: `on`.
  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(includeIfNull: true, name: 'on')
  final String? onValue;
  final List<String> recordIds;
  final ConsentState state;
  final List<ToothNumber> teeth;

  Map<String, Object?> toJson() => _$ToothConsentToJson(this);
}
