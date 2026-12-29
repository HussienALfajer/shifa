// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'set_prices_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SetPricesRequest _$SetPricesRequestFromJson(Map<String, dynamic> json) =>
    SetPricesRequest(
      commandId: json['commandId'] as String,
      rows: (json['rows'] as List<dynamic>)
          .map((e) => ServicePriceRow.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$SetPricesRequestToJson(SetPricesRequest instance) =>
    <String, dynamic>{'commandId': instance.commandId, 'rows': instance.rows};
