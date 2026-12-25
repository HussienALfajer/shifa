// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'birth_year_of.dart';
import 'hold.dart';
import 'phone_proof_state.dart';
import 'sign_in_next.dart';

part 'patient_sign_in.g.dart';

@JsonSerializable()
class PatientSignIn {
  const PatientSignIn({
    required this.attemptsLeft,
    required this.birthYearOf,
    required this.expiresAt,
    required this.hold,
    required this.next,
    required this.state,
  });

  factory PatientSignIn.fromJson(Map<String, Object?> json) =>
      _$PatientSignInFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? attemptsLeft;
  @JsonKey(includeIfNull: true)
  final BirthYearOf? birthYearOf;
  final DateTime expiresAt;
  @JsonKey(includeIfNull: true)
  final Hold? hold;
  @JsonKey(includeIfNull: true)
  final SignInNext? next;
  final PhoneProofState state;

  Map<String, Object?> toJson() => _$PatientSignInToJson(this);
}
