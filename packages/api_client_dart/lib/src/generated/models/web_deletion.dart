// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'account_deletion.dart';
import 'birth_year_of.dart';
import 'deletion_plan.dart';
import 'phone_proof_state.dart';
import 'web_deletion_next.dart';

part 'web_deletion.g.dart';

@JsonSerializable()
class WebDeletion {
  const WebDeletion({
    required this.attemptsLeft,
    required this.birthYearOf,
    required this.deletion,
    required this.expiresAt,
    required this.next,
    required this.opensAt,
    required this.plan,
    required this.state,
  });

  factory WebDeletion.fromJson(Map<String, Object?> json) =>
      _$WebDeletionFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? attemptsLeft;
  @JsonKey(includeIfNull: true)
  final BirthYearOf? birthYearOf;
  @JsonKey(includeIfNull: true)
  final AccountDeletion? deletion;
  final DateTime expiresAt;
  @JsonKey(includeIfNull: true)
  final WebDeletionNext? next;
  @JsonKey(includeIfNull: true)
  final DateTime? opensAt;
  @JsonKey(includeIfNull: true)
  final DeletionPlan? plan;
  final PhoneProofState state;

  Map<String, Object?> toJson() => _$WebDeletionToJson(this);
}
