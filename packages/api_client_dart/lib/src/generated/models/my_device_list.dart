// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'my_device.dart';

part 'my_device_list.g.dart';

@JsonSerializable()
class MyDeviceList {
  const MyDeviceList({required this.items});

  factory MyDeviceList.fromJson(Map<String, Object?> json) =>
      _$MyDeviceListFromJson(json);

  final List<MyDevice> items;

  Map<String, Object?> toJson() => _$MyDeviceListToJson(this);
}
