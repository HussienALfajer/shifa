// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'unchecked_cause.dart';

part 'unchecked_line.g.dart';

@JsonSerializable()
class UncheckedLine {
  const UncheckedLine({required this.cause, required this.lineId});

  factory UncheckedLine.fromJson(Map<String, Object?> json) =>
      _$UncheckedLineFromJson(json);

  final UncheckedCause cause;
  final String lineId;

  Map<String, Object?> toJson() => _$UncheckedLineToJson(this);
}
