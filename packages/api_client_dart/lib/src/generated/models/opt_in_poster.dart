// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'opt_in_poster.g.dart';

@JsonSerializable()
class OptInPoster {
  const OptInPoster({
    required this.clinicName,
    required this.keyword,
    required this.link,
    required this.phone,
  });

  factory OptInPoster.fromJson(Map<String, Object?> json) =>
      _$OptInPosterFromJson(json);

  final String clinicName;
  final String keyword;
  final String link;
  final String phone;

  Map<String, Object?> toJson() => _$OptInPosterToJson(this);
}
