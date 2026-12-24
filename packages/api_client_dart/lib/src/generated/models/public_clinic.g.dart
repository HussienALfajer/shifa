// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_clinic.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicClinic _$PublicClinicFromJson(Map<String, dynamic> json) => PublicClinic(
  address: json['address'] as String,
  name: json['name'] as String,
  phone: json['phone'] as String?,
  state: $enumDecode(_$PublicClinicStateEnumMap, json['state']),
  branches: (json['branches'] as List<dynamic>?)
      ?.map((e) => PublicBranch.fromJson(e as Map<String, dynamic>))
      .toList(),
  doctors: (json['doctors'] as List<dynamic>?)
      ?.map((e) => PublicDoctor.fromJson(e as Map<String, dynamic>))
      .toList(),
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
);

Map<String, dynamic> _$PublicClinicToJson(PublicClinic instance) =>
    <String, dynamic>{
      'address': instance.address,
      'branches': ?instance.branches,
      'doctors': ?instance.doctors,
      'name': instance.name,
      'phone': instance.phone,
      'state': instance.state,
      'updatedAt': ?instance.updatedAt?.toIso8601String(),
    };

const _$PublicClinicStateEnumMap = {
  PublicClinicState.published: 'published',
  PublicClinicState.stopped: 'stopped',
};
