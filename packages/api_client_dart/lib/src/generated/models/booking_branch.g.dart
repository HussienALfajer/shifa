// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'booking_branch.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BookingBranch _$BookingBranchFromJson(Map<String, dynamic> json) =>
    BookingBranch(
      address: json['address'] as String?,
      landmark: json['landmark'] as String?,
      name: json['name'] as String,
      phone: json['phone'] as String?,
      pin: json['pin'] == null
          ? null
          : GeoPin.fromJson(json['pin'] as Map<String, dynamic>),
      slug: json['slug'] as String?,
      timeZone: json['timeZone'] as String,
    );

Map<String, dynamic> _$BookingBranchToJson(BookingBranch instance) =>
    <String, dynamic>{
      'address': instance.address,
      'landmark': instance.landmark,
      'name': instance.name,
      'phone': instance.phone,
      'pin': instance.pin,
      'slug': instance.slug,
      'timeZone': instance.timeZone,
    };
