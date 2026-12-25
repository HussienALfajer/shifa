// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'booking_branch.dart';
import 'booking_clinic.dart';
import 'booking_queue.dart';
import 'booking_type.dart';
import 'fee.dart';
import 'my_doctor.dart';
import 'my_person.dart';

part 'booking_review.g.dart';

@JsonSerializable()
class BookingReview {
  const BookingReview({
    required this.arriveBefore,
    required this.askShareHealth,
    required this.branch,
    required this.bring,
    required this.changeUntil,
    required this.clinic,
    required this.decideBy,
    required this.doctor,
    required this.fee,
    required this.needsApproval,
    required this.person,
    required this.queue,
    required this.startsAt,
    required this.type,
  });

  factory BookingReview.fromJson(Map<String, Object?> json) =>
      _$BookingReviewFromJson(json);

  @JsonKey(includeIfNull: true)
  final DateTime? arriveBefore;
  final bool askShareHealth;
  final BookingBranch branch;
  @JsonKey(includeIfNull: true)
  final String? bring;
  @JsonKey(includeIfNull: true)
  final DateTime? changeUntil;
  final BookingClinic clinic;
  @JsonKey(includeIfNull: true)
  final DateTime? decideBy;
  final MyDoctor doctor;
  final Fee fee;
  final bool needsApproval;
  final MyPerson person;
  @JsonKey(includeIfNull: true)
  final BookingQueue? queue;
  final DateTime startsAt;
  final BookingType type;

  Map<String, Object?> toJson() => _$BookingReviewToJson(this);
}
