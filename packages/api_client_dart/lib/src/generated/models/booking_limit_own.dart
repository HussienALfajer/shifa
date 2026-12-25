// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'booking_limit_own.g.dart';

@JsonSerializable()
class BookingLimitOwn {
  const BookingLimitOwn({
    required this.appointmentId,
    required this.doctorName,
    required this.number,
    required this.startsAt,
  });

  factory BookingLimitOwn.fromJson(Map<String, Object?> json) =>
      _$BookingLimitOwnFromJson(json);

  final String appointmentId;
  final String doctorName;
  @JsonKey(includeIfNull: true)
  final int? number;
  final DateTime startsAt;

  Map<String, Object?> toJson() => _$BookingLimitOwnToJson(this);
}
