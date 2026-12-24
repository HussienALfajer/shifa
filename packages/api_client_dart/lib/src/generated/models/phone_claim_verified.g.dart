// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'phone_claim_verified.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PhoneClaimVerified _$PhoneClaimVerifiedFromJson(Map<String, dynamic> json) =>
    PhoneClaimVerified(
      verifiedAt: DateTime.parse(json['verifiedAt'] as String),
    );

Map<String, dynamic> _$PhoneClaimVerifiedToJson(PhoneClaimVerified instance) =>
    <String, dynamic>{'verifiedAt': instance.verifiedAt.toIso8601String()};
