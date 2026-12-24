// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'delay_call.dart';

part 'delay_told.g.dart';

@JsonSerializable()
class DelayTold {
  const DelayTold({
    required this.automatic,
    required this.call,
    required this.callList,
    required this.manual,
  });

  factory DelayTold.fromJson(Map<String, Object?> json) =>
      _$DelayToldFromJson(json);

  final int automatic;
  final int call;
  final List<DelayCall> callList;
  final int manual;

  Map<String, Object?> toJson() => _$DelayToldToJson(this);
}
