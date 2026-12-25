// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'phone_claim.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PhoneClaim _$PhoneClaimFromJson(Map<String, dynamic> json) => PhoneClaim(
  charts: (json['charts'] as List<dynamic>)
      .map((e) => PhoneClaimChart.fromJson(e as Map<String, dynamic>))
      .toList(),
  claimId: json['claimId'] as String,
  expiresAt: DateTime.parse(json['expiresAt'] as String),
  kind: $enumDecode(_$PhoneClaimKindEnumMap, json['kind']),
  phone: json['phone'] as String?,
);

Map<String, dynamic> _$PhoneClaimToJson(PhoneClaim instance) =>
    <String, dynamic>{
      'charts': instance.charts,
      'claimId': instance.claimId,
      'expiresAt': instance.expiresAt.toIso8601String(),
      'kind': instance.kind,
      'phone': instance.phone,
    };

const _$PhoneClaimKindEnumMap = {
  PhoneClaimKind.phone: 'phone',
  PhoneClaimKind.identity: 'identity',
};
