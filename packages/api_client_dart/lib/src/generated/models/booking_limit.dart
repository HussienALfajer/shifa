// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'booking_limit_kind.dart';
import 'booking_limit_own.dart';

part 'booking_limit.g.dart';

@JsonSerializable()
class BookingLimit {
  const BookingLimit({required this.kind, required this.own});

  factory BookingLimit.fromJson(Map<String, Object?> json) =>
      _$BookingLimitFromJson(json);

  final BookingLimitKind kind;
  @JsonKey(includeIfNull: true)
  final BookingLimitOwn? own;

  Map<String, Object?> toJson() => _$BookingLimitToJson(this);
}
