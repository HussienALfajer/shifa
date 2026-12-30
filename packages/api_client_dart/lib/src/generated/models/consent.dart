// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_action.dart';
import 'consent_kind.dart';
import 'consent_signer.dart';
import 'consent_state.dart';
import 'consent_treatment.dart';
import 'consent_words.dart';
import 'document_number.dart';

part 'consent.g.dart';

@JsonSerializable()
class Consent {
  const Consent({
    required this.allowed,
    required this.dentistName,
    required this.documentId,
    required this.id,
    required this.items,
    required this.kind,
    required this.line,
    required this.number,
    required this.onValue,
    required this.patientId,
    required this.photoId,
    required this.presentName,
    required this.reason,
    required this.signedAt,
    required this.signedBy,
    required this.signedOn,
    required this.startedAt,
    required this.state,
    required this.text,
    required this.validUntil,
    required this.version,
  });

  factory Consent.fromJson(Map<String, Object?> json) =>
      _$ConsentFromJson(json);

  final List<ConsentAction> allowed;
  final String dentistName;
  @JsonKey(includeIfNull: true)
  final String? documentId;
  final String id;
  final List<ConsentTreatment> items;
  final ConsentKind kind;
  @JsonKey(includeIfNull: true)
  final String? line;
  @JsonKey(includeIfNull: true)
  final DocumentNumber? number;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  /// The name has been replaced because it contains a keyword. Original name: `on`.
  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(includeIfNull: true, name: 'on')
  final String? onValue;
  final String patientId;
  @JsonKey(includeIfNull: true)
  final String? photoId;
  @JsonKey(includeIfNull: true)
  final String? presentName;
  @JsonKey(includeIfNull: true)
  final String? reason;
  @JsonKey(includeIfNull: true)
  final DateTime? signedAt;
  @JsonKey(includeIfNull: true)
  final ConsentSigner? signedBy;
  @JsonKey(includeIfNull: true)
  final String? signedOn;
  final DateTime startedAt;
  final ConsentState state;
  @JsonKey(includeIfNull: true)
  final ConsentWords? text;
  @JsonKey(includeIfNull: true)
  final String? validUntil;
  final int version;

  Map<String, Object?> toJson() => _$ConsentToJson(this);
}
