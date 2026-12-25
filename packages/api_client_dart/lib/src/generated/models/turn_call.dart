// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'turn_call.g.dart';

@JsonSerializable()
class TurnCall {
  const TurnCall({required this.at});

  factory TurnCall.fromJson(Map<String, Object?> json) =>
      _$TurnCallFromJson(json);

  final DateTime at;

  Map<String, Object?> toJson() => _$TurnCallToJson(this);
}
