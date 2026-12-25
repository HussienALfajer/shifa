// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'phone_claim_chart.dart';
import 'phone_claim_kind.dart';

part 'phone_claim.g.dart';

@JsonSerializable()
class PhoneClaim {
  const PhoneClaim({
    required this.charts,
    required this.claimId,
    required this.expiresAt,
    required this.kind,
    required this.phone,
  });

  factory PhoneClaim.fromJson(Map<String, Object?> json) =>
      _$PhoneClaimFromJson(json);

  final List<PhoneClaimChart> charts;
  final String claimId;
  final DateTime expiresAt;
  final PhoneClaimKind kind;
  @JsonKey(includeIfNull: true)
  final String? phone;

  Map<String, Object?> toJson() => _$PhoneClaimToJson(this);
}
