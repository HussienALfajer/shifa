// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'booking_review.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BookingReview _$BookingReviewFromJson(Map<String, dynamic> json) =>
    BookingReview(
      arriveBefore: json['arriveBefore'] == null
          ? null
          : DateTime.parse(json['arriveBefore'] as String),
      askShareHealth: json['askShareHealth'] as bool,
      branch: BookingBranch.fromJson(json['branch'] as Map<String, dynamic>),
      bring: json['bring'] as String?,
      changeUntil: json['changeUntil'] == null
          ? null
          : DateTime.parse(json['changeUntil'] as String),
      clinic: BookingClinic.fromJson(json['clinic'] as Map<String, dynamic>),
      decideBy: json['decideBy'] == null
          ? null
          : DateTime.parse(json['decideBy'] as String),
      doctor: MyDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
      fee: Fee.fromJson(json['fee'] as Map<String, dynamic>),
      needsApproval: json['needsApproval'] as bool,
      person: MyPerson.fromJson(json['person'] as Map<String, dynamic>),
      queue: json['queue'] == null
          ? null
          : BookingQueue.fromJson(json['queue'] as Map<String, dynamic>),
      startsAt: DateTime.parse(json['startsAt'] as String),
      type: BookingType.fromJson(json['type'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$BookingReviewToJson(BookingReview instance) =>
    <String, dynamic>{
      'arriveBefore': instance.arriveBefore?.toIso8601String(),
      'askShareHealth': instance.askShareHealth,
      'branch': instance.branch,
      'bring': instance.bring,
      'changeUntil': instance.changeUntil?.toIso8601String(),
      'clinic': instance.clinic,
      'decideBy': instance.decideBy?.toIso8601String(),
      'doctor': instance.doctor,
      'fee': instance.fee,
      'needsApproval': instance.needsApproval,
      'person': instance.person,
      'queue': instance.queue,
      'startsAt': instance.startsAt.toIso8601String(),
      'type': instance.type,
    };
