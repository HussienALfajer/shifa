// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'history_review_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HistoryReviewResult _$HistoryReviewResultFromJson(Map<String, dynamic> json) =>
    HistoryReviewResult(
      reviewed: HistoryReviewed.fromJson(
        json['reviewed'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$HistoryReviewResultToJson(
  HistoryReviewResult instance,
) => <String, dynamic>{'reviewed': instance.reviewed};
