// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'review_row.dart';

part 'reviews.g.dart';

@JsonSerializable()
class Reviews {
  const Reviews({required this.count, required this.rows});

  factory Reviews.fromJson(Map<String, Object?> json) =>
      _$ReviewsFromJson(json);

  final int count;
  final List<ReviewRow> rows;

  Map<String, Object?> toJson() => _$ReviewsToJson(this);
}
