// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'online_requests_count.g.dart';

@JsonSerializable()
class OnlineRequestsCount {
  const OnlineRequestsCount({required this.count, required this.showValue});

  factory OnlineRequestsCount.fromJson(Map<String, Object?> json) =>
      _$OnlineRequestsCountFromJson(json);

  final int count;

  /// The name has been replaced because it contains a keyword. Original name: `show`.
  @JsonKey(name: 'show')
  final bool showValue;

  Map<String, Object?> toJson() => _$OnlineRequestsCountToJson(this);
}
