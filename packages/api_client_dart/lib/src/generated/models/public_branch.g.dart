// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_branch.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicBranch _$PublicBranchFromJson(Map<String, dynamic> json) => PublicBranch(
  address: json['address'] as String?,
  city: json['city'] as String?,
  hours: (json['hours'] as List<dynamic>)
      .map((e) => PublicHours.fromJson(e as Map<String, dynamic>))
      .toList(),
  landmark: json['landmark'] as String?,
  name: json['name'] as String,
  openNow: json['openNow'] == null
      ? null
      : OpenNow.fromJson(json['openNow'] as Map<String, dynamic>),
  phone: json['phone'] as String?,
  pin: json['pin'] == null
      ? null
      : GeoPin.fromJson(json['pin'] as Map<String, dynamic>),
  slug: json['slug'] as String,
  timeZone: json['timeZone'] as String,
);

Map<String, dynamic> _$PublicBranchToJson(PublicBranch instance) =>
    <String, dynamic>{
      'address': instance.address,
      'city': instance.city,
      'hours': instance.hours,
      'landmark': instance.landmark,
      'name': instance.name,
      'openNow': instance.openNow,
      'phone': instance.phone,
      'pin': instance.pin,
      'slug': instance.slug,
      'timeZone': instance.timeZone,
    };
