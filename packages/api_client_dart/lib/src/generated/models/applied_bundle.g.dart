// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'applied_bundle.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppliedBundle _$AppliedBundleFromJson(Map<String, dynamic> json) =>
    AppliedBundle(
      applicationId: json['applicationId'] as String,
      appliedAt: DateTime.parse(json['appliedAt'] as String),
      followUp: json['followUp'] == null
          ? null
          : PlannedFollowUp.fromJson(json['followUp'] as Map<String, dynamic>),
      name: json['name'] as String,
    );

Map<String, dynamic> _$AppliedBundleToJson(AppliedBundle instance) =>
    <String, dynamic>{
      'applicationId': instance.applicationId,
      'appliedAt': instance.appliedAt.toIso8601String(),
      'followUp': instance.followUp,
      'name': instance.name,
    };
