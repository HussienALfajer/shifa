// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'branch.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Branch _$BranchFromJson(Map<String, dynamic> json) => Branch(
  address: json['address'] as String?,
  archivedAt: json['archivedAt'] == null
      ? null
      : DateTime.parse(json['archivedAt'] as String),
  area: json['area'] == null
      ? null
      : BranchPlace.fromJson(json['area'] as Map<String, dynamic>),
  city: json['city'] == null
      ? null
      : BranchPlace.fromJson(json['city'] as Map<String, dynamic>),
  id: json['id'] as String,
  landmark: json['landmark'] as String?,
  memberCount: (json['memberCount'] as num).toInt(),
  name: json['name'] as String,
  phone: json['phone'] as String?,
  pin: json['pin'] == null
      ? null
      : GeoPin.fromJson(json['pin'] as Map<String, dynamic>),
  placeCheck: json['placeCheck'] == null
      ? null
      : PlaceCheck.fromJson(json['placeCheck'] as Map<String, dynamic>),
  publicPhone: json['publicPhone'] as String?,
  timeZone: json['timeZone'] as String,
  updatedAt: DateTime.parse(json['updatedAt'] as String),
);

Map<String, dynamic> _$BranchToJson(Branch instance) => <String, dynamic>{
  'address': instance.address,
  'archivedAt': instance.archivedAt?.toIso8601String(),
  'area': instance.area,
  'city': instance.city,
  'id': instance.id,
  'landmark': instance.landmark,
  'memberCount': instance.memberCount,
  'name': instance.name,
  'phone': instance.phone,
  'pin': instance.pin,
  'placeCheck': instance.placeCheck,
  'publicPhone': instance.publicPhone,
  'timeZone': instance.timeZone,
  'updatedAt': instance.updatedAt.toIso8601String(),
};
