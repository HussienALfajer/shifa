// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'place_details.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlaceDetails _$PlaceDetailsFromJson(Map<String, dynamic> json) => PlaceDetails(
  address: json['address'] as String?,
  landmark: json['landmark'] as String?,
  pin: json['pin'] == null
      ? null
      : GeoPin.fromJson(json['pin'] as Map<String, dynamic>),
);

Map<String, dynamic> _$PlaceDetailsToJson(PlaceDetails instance) =>
    <String, dynamic>{
      'address': instance.address,
      'landmark': instance.landmark,
      'pin': instance.pin,
    };
