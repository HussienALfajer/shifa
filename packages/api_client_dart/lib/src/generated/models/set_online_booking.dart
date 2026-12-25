// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'set_online_booking.g.dart';

@JsonSerializable()
class SetOnlineBooking {
  const SetOnlineBooking({
    required this.blocked,
    required this.commandId,
    required this.expectedUpdatedAt,
  });

  factory SetOnlineBooking.fromJson(Map<String, Object?> json) =>
      _$SetOnlineBookingFromJson(json);

  final bool blocked;
  final String commandId;
  final DateTime expectedUpdatedAt;

  Map<String, Object?> toJson() => _$SetOnlineBookingToJson(this);
}
