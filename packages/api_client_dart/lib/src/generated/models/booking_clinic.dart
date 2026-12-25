// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'booking_clinic.g.dart';

@JsonSerializable()
class BookingClinic {
  const BookingClinic({
    required this.address,
    required this.name,
    required this.phone,
  });

  factory BookingClinic.fromJson(Map<String, Object?> json) =>
      _$BookingClinicFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? address;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? phone;

  Map<String, Object?> toJson() => _$BookingClinicToJson(this);
}
