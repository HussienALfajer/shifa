// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'last_weight.g.dart';

@JsonSerializable()
class LastWeight {
  const LastWeight({required this.takenAt, required this.value});

  factory LastWeight.fromJson(Map<String, Object?> json) =>
      _$LastWeightFromJson(json);

  final DateTime takenAt;
  final String value;

  Map<String, Object?> toJson() => _$LastWeightToJson(this);
}
