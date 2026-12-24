// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicPage _$PublicPageFromJson(Map<String, dynamic> json) => PublicPage(
  address: json['address'] as String?,
  checks: (json['checks'] as List<dynamic>)
      .map((e) => PublicPageCheck.fromJson(e as Map<String, dynamic>))
      .toList(),
  doctors: (json['doctors'] as List<dynamic>)
      .map((e) => PublicPageDoctor.fromJson(e as Map<String, dynamic>))
      .toList(),
  movedFrom: json['movedFrom'] == null
      ? null
      : MovedFrom.fromJson(json['movedFrom'] as Map<String, dynamic>),
  onlineBookings: (json['onlineBookings'] as num).toInt(),
  services: (json['services'] as List<dynamic>)
      .map((e) => FeeService.fromJson(e as Map<String, dynamic>))
      .toList(),
  site: json['site'] as PublicSiteOrigin,
  state: $enumDecode(_$PublicPageStateEnumMap, json['state']),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$PublicPageToJson(PublicPage instance) =>
    <String, dynamic>{
      'address': instance.address,
      'checks': instance.checks,
      'doctors': instance.doctors,
      'movedFrom': instance.movedFrom,
      'onlineBookings': instance.onlineBookings,
      'services': instance.services,
      'site': instance.site,
      'state': instance.state,
      'version': instance.version,
    };

const _$PublicPageStateEnumMap = {
  PublicPageState.never: 'never',
  PublicPageState.published: 'published',
  PublicPageState.stopped: 'stopped',
};
