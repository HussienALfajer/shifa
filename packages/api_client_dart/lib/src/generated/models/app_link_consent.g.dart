// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'app_link_consent.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppLinkConsent _$AppLinkConsentFromJson(Map<String, dynamic> json) =>
    AppLinkConsent(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
      way: $enumDecode(_$ConsentWayEnumMap, json['way']),
    );

Map<String, dynamic> _$AppLinkConsentToJson(AppLinkConsent instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'way': instance.way,
    };

const _$ConsentWayEnumMap = {
  ConsentWay.inPerson: 'in_person',
  ConsentWay.ownPhone: 'own_phone',
};
