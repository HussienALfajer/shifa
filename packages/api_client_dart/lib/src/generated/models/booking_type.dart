// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'booking_type.g.dart';

@JsonSerializable()
class BookingType {
  const BookingType({
    required this.id,
    required this.minutes,
    required this.name,
  });

  factory BookingType.fromJson(Map<String, Object?> json) =>
      _$BookingTypeFromJson(json);

  final String id;
  final int minutes;
  final String name;

  Map<String, Object?> toJson() => _$BookingTypeToJson(this);
}
