// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_device_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyDeviceList _$MyDeviceListFromJson(Map<String, dynamic> json) => MyDeviceList(
  items: (json['items'] as List<dynamic>)
      .map((e) => MyDevice.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$MyDeviceListToJson(MyDeviceList instance) =>
    <String, dynamic>{'items': instance.items};
