// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'room_order_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RoomOrderRequest _$RoomOrderRequestFromJson(Map<String, dynamic> json) =>
    RoomOrderRequest(
      branchId: json['branchId'] as String,
      ids: (json['ids'] as List<dynamic>).map((e) => e as String).toList(),
    );

Map<String, dynamic> _$RoomOrderRequestToJson(RoomOrderRequest instance) =>
    <String, dynamic>{'branchId': instance.branchId, 'ids': instance.ids};
