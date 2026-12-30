// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'tooth_number.dart';

part 'stop_item.g.dart';

@JsonSerializable()
class StopItem {
  const StopItem({
    required this.amount,
    required this.id,
    required this.name,
    required this.teeth,
  });

  factory StopItem.fromJson(Map<String, Object?> json) =>
      _$StopItemFromJson(json);

  final Money amount;
  final String id;
  final String name;
  final List<ToothNumber> teeth;

  Map<String, Object?> toJson() => _$StopItemToJson(this);
}
