// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'moved_from.g.dart';

@JsonSerializable()
class MovedFrom {
  const MovedFrom({
    required this.address,
    required this.at,
    required this.redirectsUntil,
  });

  factory MovedFrom.fromJson(Map<String, Object?> json) =>
      _$MovedFromFromJson(json);

  final String address;
  final DateTime at;
  final DateTime redirectsUntil;

  Map<String, Object?> toJson() => _$MovedFromToJson(this);
}
