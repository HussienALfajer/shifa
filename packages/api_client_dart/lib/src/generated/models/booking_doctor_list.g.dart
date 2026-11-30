// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'booking_doctor_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BookingDoctorList _$BookingDoctorListFromJson(Map<String, dynamic> json) =>
    BookingDoctorList(
      doctors: (json['doctors'] as List<dynamic>)
          .map((e) => BookingDoctor.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$BookingDoctorListToJson(BookingDoctorList instance) =>
    <String, dynamic>{'doctors': instance.doctors};
