// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'signer_relation.dart';
import 'why_not_patient.dart';

part 'consent_signer_input.g.dart';

@JsonSerializable()
class ConsentSignerInput {
  const ConsentSignerInput({
    required this.name,
    required this.relation,
    required this.whyNotPatient,
  });

  factory ConsentSignerInput.fromJson(Map<String, Object?> json) =>
      _$ConsentSignerInputFromJson(json);

  final String name;
  @JsonKey(includeIfNull: true)
  final SignerRelation? relation;
  @JsonKey(includeIfNull: true)
  final WhyNotPatient? whyNotPatient;

  Map<String, Object?> toJson() => _$ConsentSignerInputToJson(this);
}
