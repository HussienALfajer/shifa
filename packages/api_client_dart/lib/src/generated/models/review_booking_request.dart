// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'new_person.dart';

part 'review_booking_request.g.dart';

@JsonSerializable()
class ReviewBookingRequest {
  const ReviewBookingRequest({
    required this.holdId,
    this.person,
    this.personId,
  });

  factory ReviewBookingRequest.fromJson(Map<String, Object?> json) =>
      _$ReviewBookingRequestFromJson(json);

  final String holdId;
  @JsonKey(includeIfNull: false)
  final NewPerson? person;
  @JsonKey(includeIfNull: false)
  final String? personId;

  Map<String, Object?> toJson() => _$ReviewBookingRequestToJson(this);
}
