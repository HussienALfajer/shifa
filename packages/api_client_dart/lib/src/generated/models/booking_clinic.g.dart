// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'booking_clinic.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BookingClinic _$BookingClinicFromJson(Map<String, dynamic> json) =>
    BookingClinic(
      address: json['address'] as String?,
      name: json['name'] as String,
      phone: json['phone'] as String?,
    );

Map<String, dynamic> _$BookingClinicToJson(BookingClinic instance) =>
    <String, dynamic>{
      'address': instance.address,
      'name': instance.name,
      'phone': instance.phone,
    };
