// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'bundle_preview_follow_up.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BundlePreviewFollowUp _$BundlePreviewFollowUpFromJson(
  Map<String, dynamic> json,
) => BundlePreviewFollowUp(
  planned: PlannedFollowUp.fromJson(json['planned'] as Map<String, dynamic>),
  replaces: json['replaces'] == null
      ? null
      : VisitPlannedFollowUp.fromJson(json['replaces'] as Map<String, dynamic>),
);

Map<String, dynamic> _$BundlePreviewFollowUpToJson(
  BundlePreviewFollowUp instance,
) => <String, dynamic>{
  'planned': instance.planned,
  'replaces': instance.replaces,
};
