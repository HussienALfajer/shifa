// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'booking_doctor.dart';

part 'booking_doctor_list.g.dart';

@JsonSerializable()
class BookingDoctorList {
  const BookingDoctorList({required this.doctors});

  factory BookingDoctorList.fromJson(Map<String, Object?> json) =>
      _$BookingDoctorListFromJson(json);

  final List<BookingDoctor> doctors;

  Map<String, Object?> toJson() => _$BookingDoctorListToJson(this);
}
