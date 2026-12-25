// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'new_person.dart';

part 'confirm_booking_request.g.dart';

@JsonSerializable()
class ConfirmBookingRequest {
  const ConfirmBookingRequest({
    required this.booker,
    required this.holdId,
    required this.id,
    required this.privacyVersion,
    this.person,
    this.personId,
    this.shareHealth,
  });

  factory ConfirmBookingRequest.fromJson(Map<String, Object?> json) =>
      _$ConfirmBookingRequestFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? booker;
  final String holdId;
  final String id;
  @JsonKey(includeIfNull: false)
  final NewPerson? person;
  @JsonKey(includeIfNull: false)
  final String? personId;
  final int privacyVersion;
  @JsonKey(includeIfNull: false)
  final bool? shareHealth;

  Map<String, Object?> toJson() => _$ConfirmBookingRequestToJson(this);
}
